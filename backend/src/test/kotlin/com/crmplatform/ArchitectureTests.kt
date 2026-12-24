package com.crmplatform

import com.tngtech.archunit.base.DescribedPredicate
import com.tngtech.archunit.core.domain.JavaMethod
import com.tngtech.archunit.core.domain.JavaMethodCall
import com.tngtech.archunit.core.domain.JavaModifier
import com.tngtech.archunit.core.importer.ClassFileImporter
import com.tngtech.archunit.core.importer.ImportOption
import com.tngtech.archunit.lang.ArchCondition
import com.tngtech.archunit.lang.ConditionEvents
import com.tngtech.archunit.lang.SimpleConditionEvent
import com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes
import com.tngtech.archunit.lang.syntax.ArchRuleDefinition.methods
import com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses
import org.springframework.data.jpa.repository.Query
import org.springframework.transaction.annotation.Transactional
import java.io.File
import java.util.Properties
import kotlin.test.Test
import kotlin.test.assertTrue

/** Guards the backend conventions: DTO packages, domain independence, JPA-only queries and message keys. */
class ArchitectureTests {
  private val imported =
    ClassFileImporter()
      .withImportOption(ImportOption.DoNotIncludeTests())
      .importPackages("com.crmplatform")

  @Test
  fun `requests and responses live in their own packages`() {
    classes()
      .that()
      .haveSimpleNameEndingWith("Request")
      .and()
      .resideInAPackage("..api..")
      .should()
      .resideInAPackage("..api.request..")
      .check(imported)
    classes()
      .that()
      .haveSimpleNameEndingWith("Response")
      .and()
      .resideInAPackage("..api..")
      .should()
      .resideInAPackage("..api.response..")
      .check(imported)
  }

  @Test
  fun `each request or response class has its own file`() {
    val perFile =
      imported
        .filter { it.packageName.contains(".api.request") || it.packageName.contains(".api.response") }
        .filter { !it.isNestedClass && !it.simpleName.endsWith("Kt") }
        .groupBy {
          it.packageName + "/" +
            it.source
              .get()
              .fileName
              .get()
        }
    val shared = perFile.filterValues { it.size > 1 }.keys
    assertTrue(shared.isEmpty(), "More than one class per file: $shared")
  }

  @Test
  fun `the domain does not depend on web, api or message sources`() {
    noClasses()
      .that()
      .resideInAPackage("..domain..")
      .should()
      .dependOnClassesThat()
      .resideInAnyPackage("org.springframework.web..", "org.springframework.http..", "..api..")
      .orShould()
      .dependOnClassesThat()
      .haveFullyQualifiedName("org.springframework.context.MessageSource")
      .check(imported)
  }

  @Test
  fun `the domain does not depend on infrastructure or on the frameworks behind it`() {
    noClasses()
      .that()
      .resideInAPackage("..domain..")
      .should()
      .dependOnClassesThat()
      .resideInAnyPackage(
        "..infrastructure..",
        "jakarta.persistence..",
        "org.hibernate..",
        "org.springframework.beans..",
        "org.springframework.boot..",
        "org.springframework.context..",
        "org.springframework.dao..",
        "org.springframework.data..",
        "org.springframework.jdbc..",
        "org.springframework.orm..",
        "org.springframework.security..",
        "org.springframework.stereotype..",
      ).check(imported)
  }

  /** A final method on a proxied class runs on the proxy itself, whose fields are null. */
  @Test
  fun `public methods of transactional classes are open for the proxy`() {
    val transactional = Transactional::class.java
    val final =
      imported
        .filter { type ->
          type.isAnnotatedWith(transactional) || type.methods.any { it.isAnnotatedWith(transactional) }
        }.flatMap { it.methods }
        .filter { JavaModifier.PUBLIC in it.modifiers && JavaModifier.STATIC !in it.modifiers }
        .filter { JavaModifier.FINAL in it.modifiers }
        .map { it.fullName }
    assertTrue(final.isEmpty(), "Final methods on transactional classes: $final")
  }

  @Test
  fun `no native queries`() {
    methods()
      .that()
      .areAnnotatedWith(Query::class.java)
      .should(
        object : ArchCondition<JavaMethod>("not be native") {
          override fun check(
            method: JavaMethod,
            events: ConditionEvents,
          ) {
            val native = method.getAnnotationOfType(Query::class.java).nativeQuery
            if (native) events.add(SimpleConditionEvent.violated(method, "${method.fullName} is a native query"))
          }
        },
      ).check(imported)
    noClasses()
      .should()
      .callMethodWhere(
        object : DescribedPredicate<JavaMethodCall>("createNativeQuery is called") {
          override fun test(call: JavaMethodCall) = call.target.name == "createNativeQuery"
        },
      ).check(imported)
  }

  @Test
  fun `every message key used in code exists in messages properties`() {
    val known = Properties().apply { File("src/main/resources/messages.properties").reader().use(::load) }
    val callPrefixes =
      listOf(
        """build\(\s*HttpStatus\.\w+,\s*"\w+",\s*""",
        """Exception\(\s*""",
        """write\(\s*response,\s*HttpStatus\.\w+,\s*"\w+",\s*""",
      )
    val usage = Regex(callPrefixes.joinToString("|", "(?:", ")") + """"([a-z]+(?:\.[A-Za-z]+)+)"""")
    val missing =
      File("src/main/kotlin")
        .walkTopDown()
        .filter { it.extension == "kt" }
        .flatMap { file -> usage.findAll(file.readText()).map { it.groupValues[1] } }
        .filter { !known.containsKey(it) }
        .toSet()
    assertTrue(missing.isEmpty(), "Keys missing from messages.properties: $missing")
  }
}
